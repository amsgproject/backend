import { UseGuards } from '@nestjs/common';
import { Resolver, Query, Mutation, Args, Int } from '@nestjs/graphql';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { Can } from '../commun/auth/peut.decorateur';
import { CoursesService } from './courses.service';
import { Course } from './entities/course.entity';
import { CreateCourseInput } from './dto/create-course.input';
import { UpdateCourseInput } from './dto/update-course.input';

@UseGuards(PermissionsGuard)
@Resolver(() => Course)
export class CoursesResolver {
  constructor(private readonly coursesService: CoursesService) {}

  @Can('read', 'Course')
  @Query(() => [Course], { name: 'courses' })
  findAll() {
    return this.coursesService.findAll();
  }

  @Can('read', 'Course')
  @Query(() => Course, { name: 'course' })
  findOne(@Args('id', { type: () => Int }) id: number) {
    return this.coursesService.findOne(id);
  }

  @Can('create', 'Course')
  @Mutation(() => Course)
  createCourse(@Args('data') data: CreateCourseInput) {
    return this.coursesService.create(data);
  }

  @Can('update', 'Course')
  @Mutation(() => Course)
  updateCourse(
    @Args('id', { type: () => Int }) id: number,
    @Args('data') data: UpdateCourseInput,
  ) {
    return this.coursesService.update(id, data);
  }

  @Can('delete', 'Course')
  @Mutation(() => Boolean)
  async removeCourse(@Args('id', { type: () => Int }) id: number) {
    await this.coursesService.remove(id);
    return true;
  }
}
